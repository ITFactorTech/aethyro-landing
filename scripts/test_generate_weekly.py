import sys, unittest
sys.path.insert(0,"scripts")
import generate_weekly as g
class T(unittest.TestCase):
 def test_escape(self):
  b,d,e=g.render(g.validate(dict(g.FIXTURE)),"2026-12-28")
  self.assertNotIn("<script>alert",b); self.assertIn("&lt;script&gt;",b)
  self.assertIn("Written weekly autonomously by Aethyro.",b); self.assertIn("noindex",b)
 def test_slug(self): self.assertEqual(g.slugify("A B!!c"),"a-b-c")
 def test_validate_rejects(self):
  with self.assertRaises(ValueError): g.validate({"slug":"x"})
 def test_entry(self):
  _,_,e=g.render(g.validate(dict(g.FIXTURE)),"2026-12-28")
  self.assertTrue(e["path"].startswith("/blog/weekly-fixture"))
if __name__=="__main__": unittest.main()
